"use client";

import React from "react";
import {
  Laptop,
  Home,
  Utensils,
  HeartPulse,
  Gift,
  Baby,
  Dog,
  Car,
  Briefcase,
  Layers,
  Shirt,
  Compass,
  Cpu,
} from "lucide-react";
import type { CategorySummary } from "../lib/types";

interface CategoryFilterProps {
  categories: CategorySummary[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  All: <Layers className="h-3.5 w-3.5" />,
  "Home & Garden": <Home className="h-3.5 w-3.5" />,
  "Tech & Gadgets": <Laptop className="h-3.5 w-3.5" />,
  Kitchen: <Utensils className="h-3.5 w-3.5" />,
  "Health & Lifestyle": <HeartPulse className="h-3.5 w-3.5" />,
  Gifts: <Gift className="h-3.5 w-3.5" />,
  "Baby & Kids": <Baby className="h-3.5 w-3.5" />,
  "Pet Supplies": <Dog className="h-3.5 w-3.5" />,
  "Automotive & Garage": <Car className="h-3.5 w-3.5" />,
  "Office & Work From Home": <Briefcase className="h-3.5 w-3.5" />,
  "Style & Apparel": <Shirt className="h-3.5 w-3.5" />,
  "Travel & Luggage": <Compass className="h-3.5 w-3.5" />,
  "Smart Home & Lifestyle": <Cpu className="h-3.5 w-3.5" />,
};

export function CategoryFilter({
  categories,
  selectedCategory,
  onSelectCategory,
}: CategoryFilterProps) {
  const totalProductCount = categories.reduce((sum, c) => sum + c.count, 0);
  const allCategories = [{ name: "All", count: totalProductCount }, ...categories];

  return (
    <div id="categories" className="py-6 sm:py-8">
      <div className="flex items-center justify-between pb-3 sm:pb-4 flex-nowrap whitespace-nowrap">
        <h2 className="label-boutique text-[11px] tracking-[0.16em] uppercase text-[#8A6D3B] font-semibold">
          Browse by Department
        </h2>
        <span className="text-xs text-[#9A9282] font-normal">
          Showing {selectedCategory} products
        </span>
      </div>

      {/* Strictly Single Horizontal Line with Smooth Horizontal Scrolling */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none flex-nowrap w-full">
        {allCategories.map((cat) => {
          const isSelected = selectedCategory === cat.name;
          return (
            <button
              key={cat.name}
              type="button"
              onClick={() => onSelectCategory(cat.name)}
              className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-full px-4 py-2 text-[11px] font-semibold tracking-[0.14em] uppercase transition-all duration-200 border ${
                isSelected
                  ? "bg-[#26231E] text-[#FDFBF6] border-[#26231E] shadow-sm"
                  : "bg-[#FFFFFF] text-[#5E5849] border-[#ECE5D6] hover:bg-[#FAF5E9] hover:text-[#26231E] hover:border-[#A68A56]/50"
              }`}
            >
              {CATEGORY_ICONS[cat.name] || <Layers className="h-3.5 w-3.5 text-[#A68A56]" />}
              <span>{cat.name}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[9px] font-medium ${
                  isSelected ? "bg-[#3B362E] text-[#FDFBF6]" : "bg-[#FAF5E9] text-[#8A6D3B]"
                }`}
              >
                {cat.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
