"use client";

import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { X } from "lucide-react";

export function buttonStyles(
  variant: "primary" | "secondary" | "quiet" | "danger" = "primary",
  className = ""
) {
  return `button button-${variant} ${className}`.trim();
}

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "quiet" | "danger";
}) {
  return (
    <button
      type={type}
      className={buttonStyles(variant, className)}
      {...props}
    />
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className = "",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <PageHeaderContent
      eyebrow={eyebrow}
      title={title}
      description={description}
      actions={actions}
      className={className}
    />
  );
}

function PageHeaderContent({
  eyebrow,
  title,
  description,
  actions,
  className = "",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`page-header ${className}`.trim()}>
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1 className="page-title">{title}</h1>
        {description ? <p className="page-description">{description}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  );
}

export function Section({
  title,
  description,
  actions,
  children,
  className = "",
  ...props
}: HTMLAttributes<HTMLElement> & {
  title?: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <section className={`surface section ${className}`.trim()} {...props}>
      {(title || description || actions) && (
        <div className="section-heading">
          <div>
            {title ? <h2 className="section-title">{title}</h2> : null}
            {description ? <p className="section-description">{description}</p> : null}
          </div>
          {actions ? <div className="page-actions">{actions}</div> : null}
        </div>
      )}
      {children}
    </section>
  );
}

export function InlineNotice({
  tone = "info",
  children,
  className = "",
}: {
  tone?: "info" | "success" | "warning" | "error";
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`notice notice-${tone} ${className}`.trim()}
      role={tone === "error" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}

export function DialogShell({
  title,
  onClose,
  children,
  className = "",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  const pushedHistoryRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";

    // Push a lightweight history entry so Android hardware Back closes this
    // modal instead of exiting the PWA/TWA shell.
    try {
      window.history.pushState({ rfDialog: titleId }, "");
      pushedHistoryRef.current = true;
    } catch {
      pushedHistoryRef.current = false;
    }

    const handlePopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        onCloseRef.current();
      }
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();

      if (
        pushedHistoryRef.current &&
        window.history.state?.rfDialog === titleId
      ) {
        pushedHistoryRef.current = false;
        window.history.back();
      }
    };
  }, [titleId]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={`dialog ${className}`.trim()}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialog-inner">
        <div className="dialog-grab-handle sm:hidden" aria-hidden="true" />
        <header className="dialog-header">
          <h2 id={titleId} className="dialog-title">
            {title}
          </h2>
          <Button
            variant="quiet"
            className="icon-button"
            aria-label="বন্ধ করুন"
            onClick={() => onClose()}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </Button>
        </header>
        <div className="dialog-content">{children}</div>
      </div>
    </dialog>
  );
}

/**
 * Shared smooth collapse container using CSS grid rows + inner glide + inert
 * gating so closed controls are unreachable by keyboard or screen readers.
 */
export function SmoothCollapse({
  open,
  id,
  children,
  className = "",
}: {
  open: boolean;
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      id={id}
      aria-hidden={!open}
      inert={!open || undefined}
      data-open={open ? "true" : "false"}
      className={`accordion-grid ${className}`.trim()}
    >
      <div className="accordion-inner">{children}</div>
    </div>
  );
}
