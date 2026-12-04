import Link from "next/link";
import type { ComponentPropsWithRef } from "react";
import styles from "./button.module.css";

type ButtonAppearance = {
  variant?: "primary" | "secondary" | "danger" | "ghost" | "plain";
  size?: "default" | "compact" | "icon";
  reflectedLight?: "left" | "right" | "top" | "bottom";
};

type ButtonProps = ComponentPropsWithRef<"button"> & ButtonAppearance;
type ButtonLinkProps = ComponentPropsWithRef<typeof Link> & ButtonAppearance;

function buttonAppearance({
  variant = "secondary",
  size = "default",
  reflectedLight,
  className,
}: ButtonAppearance & { className?: string }) {
  return {
    className: className ? `${styles.button} ${className}` : styles.button,
    "data-variant": variant,
    "data-size": size,
    "data-reflected-light": reflectedLight,
  };
}

export function Button({ variant, size, reflectedLight, className, ...props }: ButtonProps) {
  return <button {...props} {...buttonAppearance({ variant, size, reflectedLight, className })} />;
}

export function ButtonLink({ variant, size, reflectedLight, className, ...props }: ButtonLinkProps) {
  return <Link {...props} {...buttonAppearance({ variant, size, reflectedLight, className })} />;
}
