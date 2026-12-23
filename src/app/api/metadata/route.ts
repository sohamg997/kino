import { NextRequest, NextResponse } from "next/server";
import { searchMediaCatalog } from "@/lib/metadata";
import type { MediaType } from "@/types/kino";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = req.nextUrl;
  const query = searchParams.get("q") ?? "";
  const rawType = searchParams.get("type") ?? "all";
  const filterType: MediaType | "all" =
    rawType === "movie" || rawType === "series" || rawType === "anime"
      ? rawType
      : "all";

  const result = await searchMediaCatalog(query, filterType);
  return NextResponse.json(result);
}
