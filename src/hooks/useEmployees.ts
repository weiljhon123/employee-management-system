
import { supabase } from '@/lib/supabase'
import { useEffect, useState } from 'react'
import {
    EMPLOYEE_TABLE,
    type Employee,
    type EmployeeFormValues
} from '@/types/employee'
import { notifyTransaction } from '@/utils/notify'
import { supabaseRest } from '@/utils/supabaseRest'

const sortByFirstName = (list: Employee[]) =>
    [...list].sort((a, b) => a.f_name.localeCompare(b.f_name))


// ENCRYPT PHONE NUMBER
async function encryptPhone(phone: string): Promise<string> {
    const { data, error } = await supabase.functions.invoke('encrypt-phone', {
        body: { phone },
    })

    if (error || !data?.encryptedPhone) {
        throw new Error('Failed to encrypt phone number.')
    }

    return data.encryptedPhone
}


// DECRYPT PHONE NUMBER (ADMIN ONLY)
async function decryptPhone(phone: string): Promise<string> {
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(phone) || phone.length < 40) {
        return phone
    }

    const { data, error } = await supabase.functions.invoke('decrypt-phone', {
        body: { encryptedPhone: phone },
    })

    if (error || !data?.phone) {
        throw new Error('Failed to decrypt phone number.')
    }

    return data.phone
}


export function useEmployees(isAdmin: boolean) {
    const [employees, setEmployees] = useState<Employee[]>([])
    const [loading, setLoading] = useState(true)

    // FETCH EMPLOYEES
    useEffect(() => {
        let active = true

        const fetchEmployees = async () => {
            try {
                const selectFields = isAdmin
                    ? '*'
                    : 'id,f_name,m_name,l_name,ext_name'

                const { ok, data } = await supabaseRest<Employee[]>(
                    `${EMPLOYEE_TABLE}?select=${selectFields}&order=f_name.asc`
                )

                if (!active) return

                if (ok && Array.isArray(data)) {
                    const processedEmployees = await Promise.all(
                        data.map(async (employee) => ({
                            ...employee,
                            email: isAdmin ? employee.email : '',
                            phone: isAdmin
                                ? await decryptPhone(employee.phone)
                                : '',
                        }))
                    )

                    if (active) {
                        setEmployees(sortByFirstName(processedEmployees))
                    }
                } else {
                    if (active) setEmployees([])
                }
            } catch (error) {
                console.error('Failed to fetch employees:', error)
            } finally {
                if (active) setLoading(false)
            }
        }

        fetchEmployees()

        return () => {
            active = false
        }
    }, [isAdmin])


    // ADD EMPLOYEE
    const addEmployee = async (values: EmployeeFormValues) => {
        try {
            const encryptedPhone = await encryptPhone(values.phone)

            const encryptedValues = {
                ...values,
                phone: encryptedPhone,
            }

            const { ok, data } = await supabaseRest<Employee[]>(
                EMPLOYEE_TABLE,
                {
                    method: 'POST',
                    headers: { Prefer: 'return=representation' },
                    body: JSON.stringify(encryptedValues),
                }
            )

            if (!ok) throw new Error('Failed to save employee.')

            const next: Employee = {
                ...(data?.[0] ?? {
                    id: crypto.randomUUID(),
                    ...encryptedValues,
                }),
                phone: values.phone,
            }

            setEmployees((prev) =>
                sortByFirstName([...prev, next])
            )

            notifyTransaction(true, 'Employee added', 'Failed to add employee')
        } catch (error) {
            console.error(error)
            notifyTransaction(false, 'Employee added', 'Failed to add employee')
        }
    }


    // UPDATE EMPLOYEE
    const updateEmployee = async (
        id: string,
        values: EmployeeFormValues
    ) => {
        try {
            const encryptedPhone = await encryptPhone(values.phone)

            const encryptedValues = {
                ...values,
                phone: encryptedPhone,
            }

            const { ok } = await supabaseRest<Employee[]>(
                `${EMPLOYEE_TABLE}?id=eq.${encodeURIComponent(id)}`,
                {
                    method: 'PATCH',
                    headers: { Prefer: 'return=representation' },
                    body: JSON.stringify(encryptedValues),
                }
            )

            if (!ok) throw new Error('Failed to update employee.')

            setEmployees((prev) =>
                sortByFirstName(
                    prev.map((emp) =>
                        emp.id === id ? { ...emp, ...values } : emp
                    )
                )
            )

            notifyTransaction(true, 'Employee updated', 'Failed to update employee')
        } catch (error) {
            console.error(error)
            notifyTransaction(false, 'Employee updated', 'Failed to update employee')
        }
    }


    // DELETE EMPLOYEE
    const deleteEmployee = async (id: string) => {
        const { ok } = await supabaseRest<null>(
            `${EMPLOYEE_TABLE}?id=eq.${encodeURIComponent(id)}`,
            { method: 'DELETE' }
        )

        if (ok) {
            setEmployees((prev) =>
                prev.filter((emp) => emp.id !== id)
            )
        }

        notifyTransaction(ok, 'Employee deleted', 'Failed to delete employee')
    }


    return {
        employees,
        loading,
        addEmployee,
        updateEmployee,
        deleteEmployee
    }
}
