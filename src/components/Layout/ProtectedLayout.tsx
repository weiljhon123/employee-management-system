
import { useEffect, useState } from 'react'
import { Box, Flex, Spinner, Text } from '@chakra-ui/react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import Header from '@/components/Layout/Header'
import { supabase } from '@/lib/supabase'

export default function ProtectedLayout() {
    const [loading, setLoading] = useState(true)
    const [isAdmin, setIsAdmin] = useState(false)
    const [authenticated, setAuthenticated] = useState(false)
    const location = useLocation()

    useEffect(() => {
        let active = true

        const checkUser = async () => {
            const { data: { session } } = await supabase.auth.getSession()

            if (!session) {
                if (active) {
                    setAuthenticated(false)
                    setLoading(false)
                }
                return
            }

            const { data: profile, error } = await supabase
                .from('ems-users')
                .select('is_admin')
                .eq('auth_user_id', session.user.id)
                .single()

            if (!active) return

            if (error || !profile) {
                await supabase.auth.signOut()
                setAuthenticated(false)
                setLoading(false)
                return
            }

            setAuthenticated(true)
            setIsAdmin(profile.is_admin === true)
            setLoading(false)
        }

        checkUser()

        const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
            checkUser()
        })

        return () => {
            active = false
            subscription.unsubscribe()
        }
    }, [])

    if (loading) {
        return (
            <Flex minH='100vh' align='center' justify='center'>
                <Spinner size='lg' />
            </Flex>
        )
    }

    if (!authenticated) {
        return <Navigate to='/login' replace />
    }

    if (location.pathname === '/users' && !isAdmin) {
        return <Navigate to='/dashboard' replace />
    }

    return (
        <Flex direction='column' minH='100vh' w='100%'>
            <Header isAdmin={isAdmin} />
            <Box as='main' flex='1' w='100%' p={{ base: 4, md: 6 }}>
                <Outlet context={{ isAdmin }} />
            </Box>
        </Flex>
    )
}
