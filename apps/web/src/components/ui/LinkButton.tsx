import { Link, type LinkProps } from 'react-router-dom';

type Variant = 'primary' | 'secondary' | 'ghost';

const variantClasses: Record<Variant, string> = {
  primary: 'bg-primary text-primary-foreground hover:opacity-90',
  secondary: 'bg-secondary text-secondary-foreground hover:opacity-90',
  ghost: 'bg-transparent text-foreground border border-border hover:bg-muted',
};

/** Button-styled navigation link — kept separate from Button (a real <button>)
 * since nesting an <a> inside a <button> is invalid HTML. */
export function LinkButton({
  variant = 'primary',
  className = '',
  children,
  ...rest
}: LinkProps & { variant?: Variant }) {
  return (
    <Link
      className={`inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold transition ${variantClasses[variant]} ${className}`}
      {...rest}
    >
      {children}
    </Link>
  );
}
