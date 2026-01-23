import { useEffect } from "react";

interface SEOHeadProps {
  title: string;
  description: string;
  keywords?: string;
  canonicalPath?: string;
  ogImage?: string;
  jsonLd?: object | object[];
}

const SEOHead = ({ 
  title, 
  description, 
  keywords,
  canonicalPath,
  ogImage = "https://storage.googleapis.com/gpt-engineer-file-uploads/FxU32Hzx53TxJjIY7HQx71hTwp93/social-images/social-1768063273257-1000121819.png",
  jsonLd
}: SEOHeadProps) => {
  const baseUrl = "https://nctc.lovable.app";
  const fullUrl = canonicalPath ? `${baseUrl}${canonicalPath}` : baseUrl;

  useEffect(() => {
    // Update document title
    document.title = title;

    // Helper to update or create meta tag
    const updateMetaTag = (name: string, content: string, isProperty = false) => {
      const attr = isProperty ? "property" : "name";
      let meta = document.querySelector(`meta[${attr}="${name}"]`);
      if (meta) {
        meta.setAttribute("content", content);
      } else {
        meta = document.createElement("meta");
        meta.setAttribute(attr, name);
        meta.setAttribute("content", content);
        document.head.appendChild(meta);
      }
    };

    // Update meta tags
    updateMetaTag("description", description);
    if (keywords) {
      updateMetaTag("keywords", keywords);
    }

    // Open Graph tags
    updateMetaTag("og:title", title, true);
    updateMetaTag("og:description", description, true);
    updateMetaTag("og:url", fullUrl, true);
    updateMetaTag("og:image", ogImage, true);

    // Twitter tags
    updateMetaTag("twitter:title", title);
    updateMetaTag("twitter:description", description);
    updateMetaTag("twitter:image", ogImage);

    // Canonical link
    let canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      canonical.setAttribute("href", fullUrl);
    } else {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      canonical.setAttribute("href", fullUrl);
      document.head.appendChild(canonical);
    }

    // Handle JSON-LD structured data
    if (jsonLd) {
      const schemas = Array.isArray(jsonLd) ? jsonLd : [jsonLd];
      schemas.forEach((schema, index) => {
        const scriptId = `seo-jsonld-${index}`;
        let script = document.getElementById(scriptId) as HTMLScriptElement | null;
        if (script) {
          script.textContent = JSON.stringify(schema);
        } else {
          script = document.createElement("script");
          script.id = scriptId;
          script.type = "application/ld+json";
          script.textContent = JSON.stringify(schema);
          document.head.appendChild(script);
        }
      });
    }

    // Cleanup on unmount - restore defaults
    return () => {
      document.title = "NCTC - National Computer Training Centre | Best Computer Courses in India";
      // Remove JSON-LD scripts
      if (jsonLd) {
        const schemas = Array.isArray(jsonLd) ? jsonLd : [jsonLd];
        schemas.forEach((_, index) => {
          const script = document.getElementById(`seo-jsonld-${index}`);
          if (script) script.remove();
        });
      }
    };
  }, [title, description, keywords, fullUrl, ogImage, jsonLd]);

  return null;
};

export default SEOHead;