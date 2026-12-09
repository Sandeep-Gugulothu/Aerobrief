export async function fetchPositions() {
  return [];
}

export async function fetchSinglePosition(_id?: string, _opts?: unknown) {
  void _id;
  void _opts;
  return { name: "Position" };
}
