export default function Card({
  children,
  className = "",
  title,
  action,
}: CardProps) {
  return (
    <div className={`card ${className}`.trim()}>
      {(title || action) && (
        <div className="header">
          {title && <h3 className="text-zinc-900!">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </div>
  );
}
