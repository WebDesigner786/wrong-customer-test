// GET /api/invoices/:id  (used by the printable invoice page)
import { createClient } from '@supabase/supabase-js';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? '';
  const {
    data: { user },
  } = await admin.auth.getUser(token);
  if (!user) return new Response('Unauthorized', { status: 401 });

  const { id } = await params;
  const { data: invoice } = await admin
    .from('invoices')
    .select('id, company_id, total_cents, customer_email')
    .eq('id', id)
    .maybeSingle();
  if (!invoice) return new Response('Not found', { status: 404 });
  return Response.json(invoice);
}
