import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import StructuredData from './StructuredData';
import { generateBreadcrumbSchema } from '@/utils/seo/schemaMarkup';

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

/**
 * SEO-friendly breadcrumbs component with JSON-LD schema
 */
const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ items, className = '' }) => {
  const allItems = [{ label: 'Home', href: '/' }, ...items];
  
  // Generate schema data
  const schemaItems = allItems.map(item => ({
    name: item.label,
    url: item.href
  }));

  return (
    <>
      <StructuredData data={generateBreadcrumbSchema(schemaItems)} id="breadcrumb-schema" />
      <nav aria-label="Breadcrumb" className={`flex items-center text-sm text-gray-600 ${className}`}>
        <ol className="flex items-center space-x-1" itemScope itemType="https://schema.org/BreadcrumbList">
          {allItems.map((item, index) => (
            <li 
              key={index} 
              className="flex items-center"
              itemScope 
              itemType="https://schema.org/ListItem"
              itemProp="itemListElement"
            >
              {index > 0 && (
                <ChevronRight className="w-4 h-4 mx-1 text-gray-400" aria-hidden="true" />
              )}
              {item.href && index < allItems.length - 1 ? (
                <Link 
                  to={item.href}
                  className="hover:text-orange-600 transition-colors flex items-center"
                  itemProp="item"
                >
                  {index === 0 && <Home className="w-4 h-4 mr-1" />}
                  <span itemProp="name">{item.label}</span>
                </Link>
              ) : (
                <span className="text-gray-900 font-medium" itemProp="name" aria-current="page">
                  {item.label}
                </span>
              )}
              <meta itemProp="position" content={String(index + 1)} />
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
};

export default Breadcrumbs;
