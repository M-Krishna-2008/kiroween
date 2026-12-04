import { forwardRef } from 'react';
import { scrollToSectionById } from './Navbar/useScrollSpy';
import './Button.css';

export type ButtonSize = 'sm' | 'md' | 'lg';

type BaseProps = {
  size?: ButtonSize;
  className?: string;
  disabled?: boolean;
  children: React.ReactNode;
};

type AnchorButtonProps = BaseProps &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof BaseProps> & {
    href: string;
  };

type NativeButtonProps = BaseProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof BaseProps> & {
    href?: undefined;
  };

export type ButtonProps = AnchorButtonProps | NativeButtonProps;

export const Button = forwardRef<
  HTMLAnchorElement | HTMLButtonElement,
  ButtonProps
>(function Button(
  { size = 'md', className = '', disabled = false, href, children, ...rest },
  ref
) {
  const classes = `btn btn--${size}${className ? ` ${className}` : ''}`;

  if (href !== undefined) {
    const { onClick, tabIndex, ...anchorRest } = rest as Omit<
      AnchorButtonProps,
      keyof BaseProps | 'href'
    >;

    return (
      <a
        ref={ref as React.Ref<HTMLAnchorElement>}
        href={disabled ? undefined : href}
        className={classes}
        aria-disabled={disabled ? 'true' : undefined}
        tabIndex={disabled ? -1 : tabIndex}
        onClick={(e) => {
          if (disabled) {
            e.preventDefault();
            return;
          }
          onClick?.(e);
          if (!e.defaultPrevented && href.startsWith('#') && href.length > 1) {
            e.preventDefault();
            const navEl = document.querySelector<HTMLElement>('.navbar');
            const navH = navEl?.offsetHeight ?? 84;
            const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            scrollToSectionById(href.slice(1), navH, rm);
          }
        }}
        {...anchorRest}
      >
        <span className="btn-label">{children}</span>
      </a>
    );
  }

  const buttonRest = rest as Omit<NativeButtonProps, keyof BaseProps | 'href'>;

  return (
    <button
      ref={ref as React.Ref<HTMLButtonElement>}
      type="button"
      className={classes}
      disabled={disabled}
      {...buttonRest}
    >
      <span className="btn-label">{children}</span>
    </button>
  );
});
