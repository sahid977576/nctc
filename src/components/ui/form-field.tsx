import * as React from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

interface FormFieldProps {
  label: string;
  name: string;
  error?: string;
  required?: boolean;
  hint?: string;
  children?: React.ReactNode;
  className?: string;
}

export function FormField({
  label,
  name,
  error,
  required,
  hint,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={name} className="flex items-center gap-1">
        {label}
        {required && <span className="text-destructive">*</span>}
      </Label>
      {children}
      {hint && !error && (
        <p className="text-xs text-muted-foreground">{hint}</p>
      )}
      {error && (
        <p className="text-xs text-destructive animate-in fade-in slide-in-from-top-1 duration-200">
          {error}
        </p>
      )}
    </div>
  );
}

interface ValidatedInputProps extends React.ComponentPropsWithoutRef<typeof Input> {
  label: string;
  name: string;
  error?: string;
  required?: boolean;
  hint?: string;
  onCtrlEnter?: () => void;
}

export function ValidatedInput({
  label,
  name,
  error,
  required,
  hint,
  onCtrlEnter,
  className,
  ...props
}: ValidatedInputProps) {
  return (
    <FormField label={label} name={name} error={error} required={required} hint={hint}>
      <Input
        id={name}
        name={name}
        className={cn(error && "border-destructive focus-visible:ring-destructive", className)}
        onKeyDown={(e) => {
          if (onCtrlEnter && (e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            onCtrlEnter();
          }
        }}
        aria-invalid={!!error}
        aria-describedby={error ? `${name}-error` : undefined}
        {...props}
      />
    </FormField>
  );
}

interface ValidatedTextareaProps extends React.ComponentPropsWithoutRef<typeof Textarea> {
  label: string;
  name: string;
  error?: string;
  required?: boolean;
  hint?: string;
  showShortcutHint?: boolean;
  onCtrlEnter?: () => void;
}

export function ValidatedTextarea({
  label,
  name,
  error,
  required,
  hint,
  showShortcutHint = false,
  onCtrlEnter,
  className,
  ...props
}: ValidatedTextareaProps) {
  return (
    <FormField label={label} name={name} error={error} required={required} hint={hint}>
      <div className="relative">
        <Textarea
          id={name}
          name={name}
          className={cn(error && "border-destructive focus-visible:ring-destructive", className)}
          onKeyDown={(e) => {
            if (onCtrlEnter && (e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              onCtrlEnter();
            }
          }}
          aria-invalid={!!error}
          aria-describedby={error ? `${name}-error` : undefined}
          {...props}
        />
        {showShortcutHint && (
          <span className="absolute bottom-1 right-2 text-[10px] text-muted-foreground opacity-60 pointer-events-none">
            Ctrl+Enter to submit
          </span>
        )}
      </div>
    </FormField>
  );
}
