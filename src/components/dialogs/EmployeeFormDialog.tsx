
import { useState, type FormEvent } from 'react'
import {
    Button,
    CloseButton,
    Dialog,
    Field,
    Input,
    Portal,
    SimpleGrid
} from '@chakra-ui/react'

import {
    EMPTY_EMPLOYEE_FORM,
    EMPLOYEE_FIELDS,
    type Employee,
    type EmployeeFormValues
} from '@/types/employee'

interface EmployeeFormDialogProps {
    open: boolean
    employee: Employee | null
    onClose: () => void
    onSubmit: (values: EmployeeFormValues) => Promise<void>
}

type FormErrors = Partial<Record<keyof EmployeeFormValues, string>>

// VALIDATE NAME
const isValidName = (value: string) =>
    /^[\p{L}\p{M}]+(?:[ .'-][\p{L}\p{M}]+)*$/u.test(value)

// VALIDATE EMAIL
const isValidEmail = (value: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

// VALIDATE PHONE
const isValidPhone = (value: string) => {
    const digits = value.replace(/\D/g, '')

    return (
        /^[0-9+()\-\s]+$/.test(value) &&
        digits.length >= 7 &&
        digits.length <= 15
    )
}

export default function EmployeeFormDialog({
    open,
    employee,
    onClose,
    onSubmit
}: EmployeeFormDialogProps) {

    const [values, setValues] = useState<EmployeeFormValues>(() =>
        employee
            ? {
                f_name: employee.f_name,
                m_name: employee.m_name,
                l_name: employee.l_name,
                ext_name: employee.ext_name,
                email: employee.email,
                phone: employee.phone
            }
            : EMPTY_EMPLOYEE_FORM
    )

    const [errors, setErrors] = useState<FormErrors>({})
    const [saving, setSaving] = useState(false)

    // INPUT VALIDATION
    const validateForm = (): boolean => {
        const newErrors: FormErrors = {}

        const firstName = values.f_name.trim()
        const middleName = values.m_name.trim()
        const lastName = values.l_name.trim()
        const email = values.email.trim()
        const phone = values.phone.trim()

        if (!firstName) {
            newErrors.f_name = 'First name is required.'
        } else if (!isValidName(firstName)) {
            newErrors.f_name = 'Enter a valid first name.'
        }

        if (middleName && !isValidName(middleName)) {
            newErrors.m_name = 'Enter a valid middle name.'
        }

        if (!lastName) {
            newErrors.l_name = 'Last name is required.'
        } else if (!isValidName(lastName)) {
            newErrors.l_name = 'Enter a valid last name.'
        }

        if (!email) {
            newErrors.email = 'Email is required.'
        } else if (!isValidEmail(email)) {
            newErrors.email = 'Enter a valid email address.'
        }

        if (!phone) {
            newErrors.phone = 'Phone number is required.'
        } else if (!isValidPhone(phone)) {
            newErrors.phone = 'Enter a valid phone number (7–15 digits).'
        }

        setErrors(newErrors)

        return Object.keys(newErrors).length === 0
    }

    // HANDLE FORM SUBMISSION
    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()

        if (!validateForm()) return

        setSaving(true)

        try {
            const cleanedValues = {
                ...values,
                f_name: values.f_name.trim(),
                m_name: values.m_name.trim(),
                l_name: values.l_name.trim(),
                ext_name: values.ext_name.trim(),
                email: values.email.trim(),
                phone: values.phone.trim()
            }

            await onSubmit(cleanedValues)
            onClose()
        } finally {
            setSaving(false)
        }
    }

    return (
        <Dialog.Root
            open={open}
            onOpenChange={(details) => {
                if (!details.open) onClose()
            }}
            placement='center'
        >
            <Portal>
                <Dialog.Backdrop />

                <Dialog.Positioner px='1rem'>
                    <Dialog.Content maxW='32rem' borderRadius='sm'>

                        <form onSubmit={handleSubmit}>
                            <Dialog.Header>
                                <Dialog.Title fontSize='1.125rem'>
                                    {employee ? 'Update Employee' : 'Add Employee'}
                                </Dialog.Title>
                            </Dialog.Header>

                            <Dialog.Body>
                                <SimpleGrid
                                    columns={{ base: 1, md: 2 }}
                                    gap='0.875rem'
                                >
                                    {EMPLOYEE_FIELDS.map((field) => (
                                        <Field.Root
                                            key={field.key}
                                            required={field.required}
                                            invalid={Boolean(errors[field.key])}
                                        >
                                            <Field.Label fontSize='0.8125rem'>
                                                {field.label}
                                            </Field.Label>

                                            <Input
                                                type={field.type ?? 'text'}
                                                value={values[field.key]}
                                                onChange={(e) => {
                                                    const value = e.target.value

                                                    setValues((prev) => ({
                                                        ...prev,
                                                        [field.key]: value
                                                    }))

                                                    setErrors((prev) => ({
                                                        ...prev,
                                                        [field.key]: undefined
                                                    }))
                                                }}
                                                placeholder={field.placeholder}
                                                h='2.5rem'
                                                fontSize='0.875rem'
                                                aria-invalid={Boolean(errors[field.key])}
                                            />

                                            {errors[field.key] && (
                                                <Field.ErrorText>
                                                    {errors[field.key]}
                                                </Field.ErrorText>
                                            )}
                                        </Field.Root>
                                    ))}
                                </SimpleGrid>
                            </Dialog.Body>

                            <Dialog.Footer gap='0.5rem'>
                                <Button
                                    type='button'
                                    variant='outline'
                                    size='sm'
                                    onClick={onClose}
                                >
                                    Cancel
                                </Button>

                                <Button
                                    type='submit'
                                    size='sm'
                                    loading={saving}
                                    disabled={saving}
                                >
                                    {employee ? 'Update' : 'Add'}
                                </Button>
                            </Dialog.Footer>

                            <Dialog.CloseTrigger asChild>
                                <CloseButton size='sm' />
                            </Dialog.CloseTrigger>

                        </form>
                    </Dialog.Content>
                </Dialog.Positioner>
            </Portal>
        </Dialog.Root>
    )
}
