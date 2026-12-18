import { NextResponse } from "next/server";
import { getMomentRelationships, replaceMomentRelationships } from "@/lib/admin/momentRelationships";
import { replaceCivicRelationships, type CivicRelationshipSource } from "@/lib/admin/civicRelationships";
import { civicObjectErrorResponse, readCivicObjectBody } from "../../../response";

type Params = { params: { objectType: string; objectId: string } };

export async function GET(_request: Request, { params }: Params) {
  try {
    if (params.objectType !== "moment") return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(await getMomentRelationships(params.objectId), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return civicObjectErrorResponse(error);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const sourceType = params.objectType as CivicRelationshipSource;
    if (!["entity","event","artifact","neighborhood","era","moment","place"].includes(sourceType)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = await request.clone().json().catch(() => null);
    if (body !== null && typeof body === "object" && !Array.isArray(body)
        && Array.isArray((body as { targets?: unknown[] }).targets)) {
      const result = await replaceCivicRelationships(
        sourceType,
        params.objectId,
        await readCivicObjectBody(request),
      );
      return NextResponse.json({ result });
    }
    if (params.objectType !== "moment") {
      return NextResponse.json({ error: "Invalid relationship request" }, { status: 400 });
    }
    const result = await replaceMomentRelationships(params.objectId, await readCivicObjectBody(request));
    return NextResponse.json({ result });
  } catch (error) {
    return civicObjectErrorResponse(error);
  }
}
