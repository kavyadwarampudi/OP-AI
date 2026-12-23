import ShaderBackground from '../components/ShaderBackground';

export default function ShaderBg({ className = '', style }) {
  return (
    <ShaderBackground
      className={`menu-shader ${className}`.trim()}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 0,
        ...style,
      }}
    />
  );
}