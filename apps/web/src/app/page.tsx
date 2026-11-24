import {
  getAllProducts,
  getCategoriesWithCounts,
  getFeaturedGuides,
} from "@/lib/server-data";
import { HomeClient } from "@/components/HomeClient";

export default function HomePage() {
  const products = getAllProducts();
  const categories = getCategoriesWithCounts();
  const featuredGuides = getFeaturedGuides(6);

  return (
    <HomeClient
      products={products}
      categories={categories}
      featuredGuides={featuredGuides}
    />
  );
}
