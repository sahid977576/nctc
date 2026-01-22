import { useEffect, useRef, useCallback } from "react";

declare global {
  interface Window {
    grecaptcha: {
      render: (container: HTMLElement, options: {
        sitekey: string;
        callback: (token: string) => void;
        "expired-callback": () => void;
        theme?: "light" | "dark";
        size?: "compact" | "normal";
      }) => number;
      reset: (widgetId?: number) => void;
      getResponse: (widgetId?: number) => string;
    };
    onRecaptchaLoad?: () => void;
  }
}

interface ReCaptchaProps {
  onVerify: (token: string | null) => void;
  className?: string;
}

const SITE_KEY = "6LdKCVMsAAAAAJSsC0EpZyZ5R71hiN94b2JOAmnU";

const ReCaptcha = ({ onVerify, className }: ReCaptchaProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<number | null>(null);
  const isRenderedRef = useRef(false);

  const renderRecaptcha = useCallback(() => {
    if (
      containerRef.current &&
      window.grecaptcha &&
      !isRenderedRef.current
    ) {
      try {
        widgetIdRef.current = window.grecaptcha.render(containerRef.current, {
          sitekey: SITE_KEY,
          callback: (token: string) => {
            onVerify(token);
          },
          "expired-callback": () => {
            onVerify(null);
          },
          theme: "light",
          size: "normal",
        });
        isRenderedRef.current = true;
      } catch (error) {
        // Widget might already be rendered
        console.error("reCAPTCHA render error:", error);
      }
    }
  }, [onVerify]);

  useEffect(() => {
    // Check if grecaptcha is already loaded
    if (window.grecaptcha && window.grecaptcha.render) {
      renderRecaptcha();
    } else {
      // Wait for script to load
      const checkRecaptcha = setInterval(() => {
        if (window.grecaptcha && window.grecaptcha.render) {
          clearInterval(checkRecaptcha);
          renderRecaptcha();
        }
      }, 100);

      return () => clearInterval(checkRecaptcha);
    }
  }, [renderRecaptcha]);

  return (
    <div 
      ref={containerRef} 
      className={className}
    />
  );
};

export default ReCaptcha;
