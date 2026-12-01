import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return null;
    const [{ data: profile }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", u.user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", u.user.id),
    ]);
    return { user: u.user, profile, isAdmin: !!roles?.some((r) => r.role === "admin") };
  },
});

export const accountsQuery = queryOptions({
  queryKey: ["accounts"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("accounts")
      .select("*, account_owners(user_id,is_primary,can_transfer)")
      .order("created_at");
    if (error) throw error;
    const { data: names, error: nameError } = await supabase.rpc("list_owner_names");
    if (nameError) throw nameError;
    return data.map((a) => ({ ...a, account_owners: a.account_owners.map((o) => ({ ...o, profiles: { full_name: names?.find((n) => n.id === o.user_id)?.full_name ?? "Co-owner" } })) }));
  },
});

export const txQuery = (accountId?: string) =>
  queryOptions({
    queryKey: ["tx", accountId ?? "all"],
    queryFn: async () => {
      let q = supabase.from("transactions").select("*, accounts(account_number,nickname)").order("created_at", { ascending: false }).limit(500);
      if (accountId) q = q.eq("account_id", accountId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

export const notificationsQuery = queryOptions({
  queryKey: ["notifications"],
  queryFn: async () => {
    const { data, error } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    return data;
  },
});

export const cardsQuery = queryOptions({
  queryKey: ["cards"],
  queryFn: async () => {
    const { data: u } = await supabase.auth.getUser();
    const { data, error } = await supabase.from("virtual_cards").select("*, accounts(account_number,nickname,kind)").eq("user_id", u.user?.id ?? "").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const invitationsQuery = queryOptions({
  queryKey: ["invitations"],
  queryFn: async () => {
    const { data: u } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from("joint_invitations")
      .select("*, accounts(account_number,nickname)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    const { data: names } = await supabase.rpc("list_owner_names");
    return { list: data.map((i) => ({ ...i, inviter: { full_name: names?.find((n) => n.id === i.inviter_id)?.full_name ?? "A Veloce customer" }, invitee: { full_name: names?.find((n) => n.id === i.invitee_id)?.full_name ?? "Invited customer" } })), me: u.user?.id };
  },
});
