// Contract only. A future server classifier must match an unambiguous address
// against configured service areas. Never accept a client-supplied zone or fee.
// Ask for one missing detail only if it can distinguish configured areas.
export type DeliveryClassification =
  | { status: "matched"; zoneId: string }
  | { status: "clarification-required"; field: "district" | "locality" | "postcode" }
  | { status: "unavailable"; reason: "not-configured" | "outside-service-area" | "unresolved" };

export type ClassifyDeliveryAddress = (input: {
  streetAddress: string;
  clarification?: { field: "district" | "locality" | "postcode"; value: string };
}) => Promise<DeliveryClassification>;
