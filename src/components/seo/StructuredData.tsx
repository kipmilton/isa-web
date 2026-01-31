import React, { useEffect } from 'react';

interface StructuredDataProps {
  data: object | object[];
  id?: string;
}

/**
 * Component to inject JSON-LD structured data into the page
 */
const StructuredData: React.FC<StructuredDataProps> = ({ data, id = 'structured-data' }) => {
  useEffect(() => {
    // Remove existing script with same id
    const existingScript = document.querySelector(`script[data-schema-id="${id}"]`);
    if (existingScript) {
      existingScript.remove();
    }

    // Create new script
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-schema-id', id);
    
    // Handle array of schemas
    if (Array.isArray(data)) {
      script.textContent = JSON.stringify(data);
    } else {
      script.textContent = JSON.stringify(data);
    }
    
    document.head.appendChild(script);

    return () => {
      const scriptToRemove = document.querySelector(`script[data-schema-id="${id}"]`);
      if (scriptToRemove) {
        scriptToRemove.remove();
      }
    };
  }, [data, id]);

  return null;
};

export default StructuredData;
