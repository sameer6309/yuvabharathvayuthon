import { NextResponse } from "next/server";
import { getDistrictsForState, getStatesAndUTs } from "@/lib/data/india-locations";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const state = searchParams.get("state");

  if (state) {
    const districts = getDistrictsForState(state);
    return NextResponse.json({
      ok: true,
      state,
      districts,
    });
  }

  const states = getStatesAndUTs().map((s) => ({
    name: s.name,
    type: s.type,
    code: s.code,
    districtCount: s.districts.length,
  }));

  return NextResponse.json({
    ok: true,
    total: states.length,
    states,
  });
}
