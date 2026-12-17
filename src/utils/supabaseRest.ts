
import { supabase } from '@/lib/supabase'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export interface SupabaseResult<T> {
    ok: boolean
    data: T | null
}

export async function supabaseRest<T>(
    path: string,
    init?: RequestInit
): Promise<SupabaseResult<T>> {

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
        return { ok: false, data: null }
    }

    try {
        // Get the currently logged-in user's session
        const { data: { session }, error } =
            await supabase.auth.getSession()

        if (error || !session) {
            return { ok: false, data: null }
        }

        const res = await fetch(
            `${SUPABASE_URL}/rest/v1/${path}`,
            {
                ...init,
                headers: {
                    apikey: SUPABASE_ANON_KEY,
                    Authorization: `Bearer ${session.access_token}`,
                    'Content-Type': 'application/json',
                    ...(init?.headers ?? {}),
                },
            }
        )

        if (!res.ok) {
            console.error('Supabase REST error:', await res.text())
            return { ok: false, data: null }
        }

        if (res.status === 204) {
            return { ok: true, data: null }
        }

        return {
            ok: true,
            data: (await res.json()) as T
        }

    } catch (error) {
        console.error('Supabase REST error:', error)
        return { ok: false, data: null }
    }
}
