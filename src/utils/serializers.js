export const publicUser = (u) => ({
  id: u.id,
  tenantId: u.tenantId,
  email: u.email,
  firstName: u.firstName,
  lastName: u.lastName,
  role: u.role,
  isActive: u.isActive,
  createdAt: u.createdAt,
});
