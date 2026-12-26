/* Без фото у каждого своя фигура и буква: по ней человека легко узнать в списке. */
const SHAPES = ['50%', '34%', '50% 50% 18% 50%', '18% 50% 50% 50%', '46% 54% 42% 58% / 56% 44% 56% 44%'];

export function Avatar({ user, name, color, size = 44, online, ring }) {
  const label = (user?.name || name || '?').trim().charAt(0).toUpperCase();
  const radius = SHAPES[(user?.id || label.charCodeAt(0)) % SHAPES.length];
  return (
    <span className={`avatar ${ring ? `avatar--${ring}` : ''}`} style={{ '--size': `${size}px` }}>
      <span className="avatar__face" style={{ background: user?.color || color || '#2f37f5', borderRadius: user?.avatar ? '50%' : radius }}>
        {user?.avatar ? <img src={user.avatar} alt="" /> : label}
      </span>
      {online && <span className="avatar__dot" title="в сети" />}
    </span>
  );
}
