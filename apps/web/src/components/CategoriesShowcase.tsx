"use client";

import React, { useState } from "react";
import Image from "next/image";
import { ArrowUpRight, Layers, ChevronDown } from "lucide-react";
import { Reveal } from "./motion/Reveal";

interface CategoryShowcaseItem {
  name: string;
  count: number;
  description: string;
  imageUrl: string;
  tag: string;
}

const FEATURED_DEPARTMENTS: CategoryShowcaseItem[] = [
  {
    name: "Tech & Gadgets",
    count: 256,
    description: "Laptops, precision audio, smart home devices, and computer peripherals.",
    imageUrl: "https://www.supplyusa.com/images/wp-content/uploads/2025/08/Apple-MacBook-Air-13-inch.webp",
    tag: "High Performance",
  },
  {
    name: "Home & Garden",
    count: 455,
    description: "True HEPA air purifiers, climate control, indoor living, and garden tools.",
    imageUrl: "https://www.supplyusa.com/images/wp-content/uploads/2025/05/Air-Purifiers-for-Cleaner-Air-at-Home.webp",
    tag: "Daily Living",
  },
  {
    name: "Kitchen",
    count: 143,
    description: "Pre-seasoned cast iron skillets, chef knives, bakeware, and countertop appliances.",
    imageUrl: "https://www.supplyusa.com/social/best-bakeware-oven-pans.jpg",
    tag: "Culinary Craft",
  },
  {
    name: "Health & Lifestyle",
    count: 251,
    description: "Accurate blood pressure monitors, wellness tools, massage, and ergonomics.",
    imageUrl: "https://www.supplyusa.com/images/wp-content/uploads/2025/06/Best-Blood-Pressure-Monitors-for-Accurate-Readings-at-Home.webp",
    tag: "Clinical Precision",
  },
  {
    name: "Baby & Kids",
    count: 67,
    description: "BPA-free feeding gear, nursery safety systems, strollers, and care essentials.",
    imageUrl: "https://www.supplyusa.com/images/wp-content/uploads/2025/06/Baby-feeding-gear.webp",
    tag: "Pediatric Verified",
  },
  {
    name: "Office & Work From Home",
    count: 43,
    description: "Ergonomic seating, workspace organization, monitors, and productivity gear.",
    imageUrl: "https://www.supplyusa.com/social/best-desk-accessories-2027.jpg",
    tag: "Productivity",
  },
  {
    name: "Pet Supplies",
    count: 61,
    description: "Automated feeders, pet grooming, safe toys, and everyday pet comfort.",
    imageUrl: "https://www.supplyusa.com/images/wp-content/uploads/2026/02/Untitled-design.png",
    tag: "Care & Comfort",
  },
  {
    name: "Gifts",
    count: 144,
    description: "Thoughtfully curated gifts, luxury keepsakes, and heirloom-quality finds.",
    imageUrl: "https://www.supplyusa.com/images/wp-content/uploads/2026/03/Untitled-design-68.png",
    tag: "Curated Selections",
  },
  {
    name: "Style & Apparel",
    count: 42,
    description: "Tested footwear, timeless wardrobe staples, leather goods, and accessories.",
    imageUrl: "https://www.supplyusa.com/social/best-boots-review-2026.jpg",
    tag: "Wardrobe & Craft",
  },
  {
    name: "Travel & Luggage",
    count: 35,
    description: "Durable carry-on luggage, universal adapters, organizers, and adventure packs.",
    imageUrl: "https://www.supplyusa.com/social/best-travel-essentials-2027.jpg",
    tag: "Global Transit",
  },
  {
    name: "Automotive & Garage",
    count: 29,
    description: "Heavy-duty shelving, space heaters, power tools, and workshop equipment.",
    imageUrl: "https://www.supplyusa.com/social/best-garage-shelving.jpg",
    tag: "Workshop & Auto",
  },
  {
    name: "Smart Home & Lifestyle",
    count: 12,
    description: "Video doorbells, mesh wireless routers, smart sensors, and connected living.",
    imageUrl: "https://www.supplyusa.com/social/best-video-doorbells.jpg",
    tag: "Connected Living",
  },
];

interface CategoriesShowcaseProps {
  onSelectCategory: (categoryName: string) => void;
}

export function CategoriesShowcase({ onSelectCategory }: CategoriesShowcaseProps) {
  const [showAllDepartments, setShowAllDepartments] = useState(false);
  const displayedDepartments = showAllDepartments
    ? FEATURED_DEPARTMENTS
    : FEATURED_DEPARTMENTS.slice(0, 6);

  const handleCategoryClick = (catName: string) => {
    onSelectCategory(catName);
    const target = document.getElementById("products");
    if (target) {
      target.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section id="categories" className="py-24 sm:py-32 bg-[#FAF5E9] border-t border-[#DDD3C0]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 mb-14">
          <div>
            <Reveal>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#8A6D3B] border-2 border-[#DDD3C0] mb-3 shadow-2xs">
                <Layers className="h-3 w-3 text-[#A68A56]" />
                <span>All 12 Curated Departments</span>
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <h2 className="text-3xl sm:text-5xl font-light tracking-tight text-[#26231E] font-serif-heading">
                Explore by Specialized Department
              </h2>
            </Reveal>

            <Reveal delay={0.2}>
              <p className="text-xs sm:text-sm text-[#5E5849] mt-2.5 max-w-2xl leading-[1.7] font-light">
                Explore the product catalog by department. Click a collection to filter recommendations and compare the documented specifications.
              </p>
            </Reveal>
          </div>

          <Reveal delay={0.2}>
            <button
              type="button"
              onClick={() => setShowAllDepartments(!showAllDepartments)}
              className="btn-secondary rounded-full py-2.5 px-6 text-[10px] whitespace-nowrap bg-white hover:bg-[#F2EBDC] border-2 border-[#DDD3C0] hover:border-[#A68A56] font-semibold tracking-[0.14em] cursor-pointer"
            >
              <span>{showAllDepartments ? "Show 6 Featured" : "View All 12 Departments"}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[#A68A56] transition-transform duration-300 ${
                  showAllDepartments ? "rotate-180" : ""
                }`}
              />
            </button>
          </Reveal>
        </div>

        {/* 6 Cards by Default in 3-Column Balanced Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7 grid-auto-rows-fr">
          {displayedDepartments.map((dept, idx) => (
            <Reveal key={dept.name} delay={idx * 0.03} className="h-full">
              <div
                onClick={() => handleCategoryClick(dept.name)}
                className="group relative h-full flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-[#D8CEBA] bg-white p-6 shadow-[0_4px_16px_rgba(38,35,30,0.06)] hover:shadow-[0_20px_40px_-15px_rgba(38,35,30,0.14),0_0_0_1.5px_rgba(166,138,86,0.6)] hover:border-[#A68A56] hover:-translate-y-1.5 transition-all duration-500 ease-out cursor-pointer ring-1 ring-[#ECE5D6]/80"
              >
                <div>
                  {/* Department Image Stage */}
                  <div
                    className="relative h-44 w-full rounded-2xl overflow-hidden bg-[#FAF5E9] border-2 border-[#D8CEBA]/70 shadow-inner"
                    style={{ position: "relative" }}
                  >
                    <Image
                      src={dept.imageUrl}
                      alt={dept.name}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                      className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />

                    {/* Department Tag Overlay */}
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-white/95 backdrop-blur-xs px-2.5 py-0.5 text-[9px] font-semibold tracking-[0.14em] uppercase text-[#8A6D3B] border border-[#DDD3C0] shadow-2xs">
                      {dept.tag}
                    </span>

                    {/* Count Pill */}
                    <span className="absolute bottom-2.5 right-2.5 rounded-full bg-[#26231E]/90 backdrop-blur-xs px-2.5 py-0.5 text-[9px] font-sans font-medium text-white shadow-xs">
                      {dept.count} tested picks
                    </span>
                  </div>

                  {/* Title and Editorial Summary */}
                  <div className="mt-5">
                    <h3 className="text-xl font-normal font-serif-heading text-[#26231E] group-hover:text-[#8A6D3B] transition-colors leading-snug line-clamp-2 min-h-[2.75em]">
                      {dept.name}
                    </h3>
                    <p className="mt-2 text-xs text-[#5E5849] leading-[1.65] font-light line-clamp-2">
                      {dept.description}
                    </p>
                  </div>
                </div>

                {/* Footer Action */}
                <div className="mt-6 pt-3.5 border-t-2 border-[#ECE5D6] flex items-center justify-between text-[10px] font-semibold tracking-[0.14em] uppercase text-[#8A6D3B] group-hover:text-[#26231E] transition-colors">
                  <span>Explore Department</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </div>
            </Reveal>
          ))}
        </div>

        {/* View All Departments Toggle Button */}
        <div className="mt-12 sm:mt-14 flex justify-center">
          <button
            type="button"
            onClick={() => setShowAllDepartments(!showAllDepartments)}
            className="group inline-flex items-center gap-2.5 rounded-full bg-[#FFFFFF] hover:bg-[#26231E] text-[#26231E] hover:text-[#FDFBF6] px-8 py-3.5 text-xs font-semibold tracking-[0.16em] uppercase border-2 border-[#DDD3C0] hover:border-[#26231E] shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer"
          >
            <span>
              {showAllDepartments
                ? "Show Less (6 Departments)"
                : "View All 12 Curated Departments"}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[#A68A56] group-hover:text-[#D4AF37] transition-transform duration-300 ${
                showAllDepartments ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>
      </div>
    </section>
  );
}
