import { NextResponse } from "next/server";
import { replaceEventEras } from "@/lib/admin/civicRelationships";
import { civicObjectErrorResponse, readCivicObjectBody } from "../../../response";

type Params = { params: { objectType: string; objectId: string } };

export async function POST(request: Request, { params }: Params) {
  try {
    if (params.objectType !== "event") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({
      result: await replaceEventEras(
        params.objectId,
        await readCivicObjectBody(request),
      ),
    });
  } catch (error) {
    return civicObjectErrorResponse(error);
  }
}
