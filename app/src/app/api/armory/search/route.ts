import { NextResponse } from "next/server";
import { ArmoryFetchError, searchArmoryCharacters } from "@/lib/armory";
import { requireApiSession } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { errorResponse } = await requireApiSession({ minRole: "MEMBER" });
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";
  const region = searchParams.get("region") ?? "eu";

  try {
    const { characters } = await searchArmoryCharacters(query, region);
    return NextResponse.json({ characters });
  } catch (err) {
    if (err instanceof ArmoryFetchError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Impossible de contacter AION2 Armory pour le moment." },
      { status: 502 }
    );
  }
}
