import { NextRequest, NextResponse } from "next/server";
import {
  getCategoryImagesById,
  INITIAL_IMAGE_COUNT,
} from "@/lib/shopify/data";

function parseFirst(raw: string | null): number {
  if (raw == null) {
    return INITIAL_IMAGE_COUNT;
  }

  const parsed = Number(raw);

  if (Number.isFinite(parsed) === false) {
    return INITIAL_IMAGE_COUNT;
  }

  return Math.min(Math.max(Math.floor(parsed), 1), 24);
}

export async function GET(request: NextRequest) {
  const categoryId = request.nextUrl.searchParams.get("categoryId");

  if (categoryId == null || categoryId.trim() === "") {
    return NextResponse.json(
      { error: "categoryId は必須です。" },
      { status: 400 },
    );
  }

  const first = parseFirst(request.nextUrl.searchParams.get("first"));
  const rawAfter = request.nextUrl.searchParams.get("after");
  const after = rawAfter == null || rawAfter === "" ? null : rawAfter;

  try {
    const result = await getCategoryImagesById(categoryId, {
      first,
      after,
    });

    return NextResponse.json(
      {
        images: result.images,
        pageInfo: result.pageInfo,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("カテゴリ画像APIでエラーが発生しました", error);
    return NextResponse.json(
      { error: "カテゴリ画像の取得に失敗しました。" },
      { status: 500 },
    );
  }
}
