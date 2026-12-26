export async function requireAdmin(supabase: any, userId: string) {
  const { data: isAdmin, error: adminError } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (adminError) throw new Error("Forbidden: could not verify device approval authority");
  if (isAdmin === true) return;
  const { data: isOwner, error: ownerError } = await supabase.rpc("has_role", { _user_id: userId, _role: "owner" });
  if (ownerError || isOwner !== true) throw new Error("Forbidden: admin or owner role required");
}
