import { HttpError } from "../../../shared/httpError.js";
export function turfChanges(action: unknown) {
  switch (action) {
    case "activate":
      return { from: ["DRAFT", "INACTIVE"], to: "ACTIVE" } as const;
    case "deactivate":
      return { from: ["ACTIVE"], to: "INACTIVE" } as const;
    case "suspend":
      return { from: ["ACTIVE"], to: "SUSPENDED" } as const;
    case "restore":
      return { from: ["SUSPENDED"], to: "ACTIVE" } as const;
    default:
      throw new HttpError(400, "Invalid turf action.");
  }
}
