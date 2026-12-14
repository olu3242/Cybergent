/** Null bindings are explicit broad compatibility credentials. Bound keys cannot
 * acquire a different connection's authority through client-supplied metadata. */
export function gatewayConnectionAllowed(auth: { connectionId?: string | null }, connectionId: string | null | undefined) {
  return auth.connectionId == null || auth.connectionId === connectionId;
}
