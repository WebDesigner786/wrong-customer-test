// GET /api/invoices/:id  (fixed: the invoice must belong to the caller's company)
import { createClient } from '@supabase/supabase-js';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? '';
  const {
    data: { user },
  } = await admin.auth.getUser(token);
  if (!user) return new Response('Unauthorized', { status: 401 });

  const { data: member } = await admin
    .from('company_members')
    .select('company_id')
    .eq('user_id', user.id)
    .is('removed_at', null)
    .maybeSingle();
  if (!member) return new Response('Forbidden', { status: 403 });

  const { id } = await params;
  const { data: invoice } = await admin
    .from('invoices')
    .select('id, company_id, total_cents, customer_email')
    .eq('id', id)
    .eq('company_id', member.company_id)
    .maybeSingle();
  if (!invoice) return new Response('Not found', { status: 404 });
  return Response.json(invoice);
}
