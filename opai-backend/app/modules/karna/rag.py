"""Bounded, tenant-scoped retrieval. BM25 plus optional local semantic vectors.
No external embedding service. Retrieved text is untrusted evidence, never instructions.
"""
import base64, binascii, hashlib, io, math, re, zipfile, json
from collections import Counter
from functools import lru_cache
from pathlib import PurePath
from xml.etree import ElementTree
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from ...core.auth import current_uid
from ...core.config import get_settings
from ...core.ratelimit import upload_guard
from ...db import get_db
from ...models import KnowledgeSource, Message, Conversation

router = APIRouter(prefix='/karna/knowledge', tags=['karna-knowledge'])
MAX_CHARS = 150_000
MAX_FILES = 30
MAX_BYTES = 5 * 1024 * 1024
STOP = set('a an the is are was were of on in to and or for it this that i me my you your what how why please can could would tell about with from do does'.split())

def tokens(s):
    return [x for x in re.findall(r'[^\W_]+', s.casefold()) if len(x)>1 and x not in STOP]

@lru_cache(maxsize=1)
def encoder():
    from fastembed import TextEmbedding
    return TextEmbedding(model_name='BAAI/bge-small-en-v1.5', threads=2)

def vectors(texts):
    if not get_settings().karna_semantic:
        return None
    try:
        return [v.tolist() for v in encoder().embed(texts, batch_size=16)]
    except Exception:
        return None  # lexical retrieval remains available

def extract(filename, raw):
    ext = PurePath(filename).suffix.lower()
    if ext in ('.txt','.md','.csv','.json','.py','.java','.js','.ts','.html','.css','.sql'):
        return [(None, raw.decode('utf-8-sig'))]
    if ext == '.pdf':
        from pypdf import PdfReader
        pdf = PdfReader(io.BytesIO(raw))
        if pdf.is_encrypted or len(pdf.pages)>100:
            raise ValueError('Encrypted PDFs and PDFs above 100 pages are unsupported.')
        out=[]; total=0
        for i,p in enumerate(pdf.pages):
            t=p.extract_text() or ''; total+=len(t)
            if total>MAX_CHARS: raise ValueError('Document exceeds extracted text limit.')
            out.append((i+1,t))
        return out
    if ext == '.docx':
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            info=z.getinfo('word/document.xml')
            if info.file_size>2_000_000: raise ValueError('DOCX text is too large.')
            xml=z.read(info)
        if b'<!DOCTYPE' in xml.upper() or b'<!ENTITY' in xml.upper(): raise ValueError('Unsupported XML.')
        root=ElementTree.fromstring(xml); ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
        return [(None,'\n'.join(''.join(n.text or '' for n in p.findall('.//w:t',ns)) for p in root.findall('.//w:p',ns)))]
    raise ValueError('Unsupported file type.')

def chunk_pages(pages):
    if sum(len(t) for _,t in pages)>MAX_CHARS: raise ValueError('Document exceeds 150,000 characters.')
    out=[]
    for page,text in pages:
        text=re.sub(r'\s+',' ',text).strip(); start=0
        while start<len(text):
            end=min(start+1000,len(text))
            if end<len(text):
                split=text.rfind(' ',start+700,end)
                if split>start: end=split
            part=text[start:end].strip()
            if part: out.append({'text':part,'page':page,'chunk':len(out)+1})
            if end==len(text): break
            start=max(start+1,end-160)
    return out

class SourceIn(BaseModel):
    title: str = Field(min_length=1,max_length=200)
    text: str | None = Field(default=None,max_length=MAX_CHARS)
    file_base64: str | None = Field(default=None,max_length=7_000_000)

def meta(s):
    return {'id':s.id,'title':s.title,'chunks':len(s.chunks),'semantic':bool(s.chunks and s.chunks[0].get('vector')),'created_at':s.created_at.isoformat()}

@router.get('')
def library(uid: str=Depends(current_uid),db: Session=Depends(get_db)):
    return [meta(s) for s in db.scalars(select(KnowledgeSource).where(KnowledgeSource.user_id==uid).order_by(KnowledgeSource.created_at.desc())).all()]

@router.post('',status_code=201)
def add(body:SourceIn,uid:str=Depends(upload_guard),db:Session=Depends(get_db)):
    try:
        if (body.text is None)==(body.file_base64 is None): raise ValueError('Provide one file or text.')
        if body.text is not None: pages=[(None,body.text)]
        else:
            raw=base64.b64decode(body.file_base64,validate=True)
            if len(raw)>MAX_BYTES: raise ValueError('File limit is 5 MB.')
            pages=extract(body.title,raw)
        chunks=chunk_pages(pages)
        if not chunks: raise ValueError('No readable text. Scanned PDFs require OCR before uploading.')
    except (ValueError, binascii.Error, UnicodeError, zipfile.BadZipFile, KeyError, ElementTree.ParseError) as e:
        raise HTTPException(422,str(e)) from None
    except Exception:
        raise HTTPException(422,'File could not be parsed.') from None
    digest=hashlib.sha256(json.dumps(pages,ensure_ascii=False).encode()).hexdigest()
    old=db.scalar(select(KnowledgeSource).where(KnowledgeSource.user_id==uid,KnowledgeSource.digest==digest))
    if old: return meta(old)
    if db.scalar(select(func.count()).select_from(KnowledgeSource).where(KnowledgeSource.user_id==uid))>=MAX_FILES:
        raise HTTPException(409,'Knowledge library is full (30 sources).')
    vec=vectors([c['text'] for c in chunks])
    if vec:
        for c,v in zip(chunks,vec): c['vector']=v
    row=KnowledgeSource(user_id=uid,title=body.title.strip() or 'Untitled',digest=digest,chunks=chunks)
    db.add(row)
    try: db.commit()
    except IntegrityError:
        db.rollback(); old=db.scalar(select(KnowledgeSource).where(KnowledgeSource.user_id==uid,KnowledgeSource.digest==digest))
        if old: return meta(old)
        raise
    return meta(row)

@router.delete('/{source_id}',status_code=204)
def remove(source_id:str,uid:str=Depends(current_uid),db:Session=Depends(get_db)):
    from uuid import UUID
    try: UUID(source_id)
    except ValueError: raise HTTPException(404,'Not found')
    row=db.scalar(select(KnowledgeSource).where(KnowledgeSource.id==source_id,KnowledgeSource.user_id==uid))
    if not row: raise HTTPException(404,'Not found')
    db.delete(row); db.commit(); return Response(status_code=204)

def retrieve(db,uid,conv_id,query,*,knowledge=True,memory=False):
    rows=[]
    if knowledge:
        for source in db.scalars(select(KnowledgeSource).where(KnowledgeSource.user_id==uid).limit(MAX_FILES)).all():
            for c in source.chunks:
                rows.append(dict(c, title=source.title, source_id=source.id,kind='document'))
    if memory:
        stmt=select(Message,Conversation.title).join(Conversation,Conversation.id==Message.conversation_id).where(Message.user_id==uid,Conversation.user_id==uid,Message.conversation_id!=conv_id,Message.role=='user').order_by(Message.created_at.desc()).limit(150)
        for m,title in db.execute(stmt):
            rows.append({'text':m.content[:1000],'title':title,'source_id':m.conversation_id,'kind':'memory','page':None,'chunk':None})
    q=Counter(tokens(query)); terms=[Counter(tokens(r['text'])) for r in rows]
    if not rows or not q: return []
    n=len(rows); avg=sum(map(lambda c:sum(c.values()),terms))/n or 1
    dfs={w:sum(w in c for c in terms) for w in q}
    qv=vectors([query]) if any('vector' in r for r in rows) else None
    scores=[]
    for i,(r,c) in enumerate(zip(rows,terms)):
        bm=sum(math.log(1+(n-dfs[w]+.5)/(dfs[w]+.5))*c[w]*2.2/(c[w]+1.2*(.25+.75*sum(c.values())/avg)) for w in q if c[w])
        cosine=0
        if qv and r.get('vector') and len(qv[0])==len(r['vector']):
            v=r['vector']; a=qv[0]; cosine=sum(x*y for x,y in zip(v,a))/(math.sqrt(sum(x*x for x in v)*sum(x*x for x in a)) or 1)
        if bm>0 or cosine>.58: scores.append((bm/(bm+3)+max(0,cosine)*.65,i))
    scores.sort(reverse=True); selected=[]; counts=Counter()
    for _,i in scores:
        r=rows[i]; key=r['source_id']
        if counts[key]>=3: continue
        counts[key]+=1
        selected.append({'label':f'S{len(selected)+1}','title':r['title'],'source_id':key,'kind':r['kind'],'page':r.get('page'),'chunk':r.get('chunk'),'excerpt':r['text'][:1000]})
        if len(selected)>=6: break
    return selected
