import type { ComponentPropsWithRef } from "react";
import styles from "./field.module.css";

type FieldVariant = "default" | "plain";
type FieldAppearance = { variant?: FieldVariant };

function fieldClass(variant: FieldVariant | undefined, className?: string) {
  if (variant === "plain") return className;
  return className ? `${styles.field} ${className}` : styles.field;
}

export function Input({ variant, className, ...props }: ComponentPropsWithRef<"input"> & FieldAppearance) {
  return <input {...props} className={fieldClass(variant, className)} />;
}

export function Textarea({ variant, className, ...props }: ComponentPropsWithRef<"textarea"> & FieldAppearance) {
  return <textarea {...props} className={fieldClass(variant, className)} />;
}

export function Select({ variant, className, ...props }: ComponentPropsWithRef<"select"> & FieldAppearance) {
  return <select {...props} className={fieldClass(variant, className)} />;
}
