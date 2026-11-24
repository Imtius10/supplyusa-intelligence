import {
  getAllProducts,
  getCategoriesWithCounts,
  getFeaturedGuides,
  getBestSellers,
} from "@/lib/server-data";
import { HomeClient } from "@/components/HomeClient";

export default function HomePage() {
  const products = getAllProducts();
  const bestSellers = getBestSellers(14);
  const categories = getCategoriesWithCounts();
  const featuredGuides = getFeaturedGuides(6);

  return (
    <HomeClient
      products={products}
      bestSellers={bestSellers}
      categories={categories}
      featuredGuides={featuredGuides}
    />
  );
}
