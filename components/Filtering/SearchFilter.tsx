"use client";

import { Input } from "@/components/ui/input";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { Search, X } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";

interface SearchFilterProps {
  paramName?: string;
  placeholder?: string;
  className?: string;
  /** For a list far down a page: no jump to the top, and back to its first page. */
  keepScroll?: boolean;
}

export default function SearchFilter({
  paramName = "searchTerm",
  placeholder,
  className = "",
  keepScroll = false,
}: SearchFilterProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentValue = searchParams.get(paramName) || "";

  const [value, setValue] = useState(currentValue);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Keep local state in sync when URL changes
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setValue(currentValue);
    }, 0);

    return () => clearTimeout(timeoutId);
  }, [currentValue]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const go = (params: URLSearchParams) => {
    if (keepScroll) params.delete("page");
    router.push(`?${params.toString()}`, { scroll: !keepScroll });
  };

  const updateURL = (term: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (term.trim()) {
      params.set(paramName, term.trim());
    } else {
      params.delete(paramName);
    }
    go(params);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setValue(newValue);

    // Debounce
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      updateURL(newValue);
    }, 400);
  };

  const clearSearch = () => {
    setValue("");

    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    const params = new URLSearchParams(searchParams.toString());
    params.delete(paramName);
    go(params);
  };

  return (
    <div className={`relative ${className ? className : 'w-full lg:w-64'}`}>
      {/* Search icon */}
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />

      <Input
        value={value}
        onChange={handleChange}
        placeholder={placeholder ? placeholder : t("searching")}
        className="pl-9 pr-9"
      />

      {value.length > 0 && (
        <button
          type="button"
          onClick={clearSearch}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full
                     text-gray-400 hover:text-gray-600 hover:bg-gray-100
                     transition-colors"
          aria-label="Clear search"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}