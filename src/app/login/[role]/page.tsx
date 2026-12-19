import React from "react";
import { notFound } from "next/navigation";
import { LoginClient, type LoginRoleSlug } from "@/components/auth/LoginClient";

const VALID_ROLE_SLUGS: LoginRoleSlug[] = [
  "student",
  "mentor",
  "organiser",
  "college",
  "recruiter",
  "government",
];

export function generateStaticParams() {
  return VALID_ROLE_SLUGS.map((role) => ({ role }));
}

export default async function RoleLoginPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  if (!VALID_ROLE_SLUGS.includes(role as LoginRoleSlug)) {
    notFound();
  }
  return <LoginClient initialRole={role as LoginRoleSlug} dedicatedMode />;
}
