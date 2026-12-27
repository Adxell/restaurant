import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { RegisterForm } from './register-form'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const setup = (...responses: Response[]) => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => responses.shift()!)
  vi.stubGlobal('fetch', fetch)
  const onSuccess = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RegisterForm onSuccess={onSuccess} />
    </QueryClientProvider>,
  )
  return { fetch, onSuccess }
}

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

const pickDate = async (year: string, month: string, day: string) => {
  fireEvent.click(screen.getByLabelText('Date of birth'))
  // The calendar rebuilds its menus when the form re-renders, so retry until
  // the choice sticks.
  const choose = (menu: string, value: string) =>
    waitFor(() => {
      fireEvent.change(screen.getByLabelText(menu), { target: { value } })
      expect((screen.getByLabelText(menu) as HTMLSelectElement).value).toBe(value)
    })
  await choose('Choose the Year', year)
  await choose('Choose the Month', month)
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`${day}.*${year}`) }))
}

test('shows an error on every empty field and sends nothing', async () => {
  const { fetch } = setup()
  submit()
  expect(await screen.findAllByRole('alert')).toHaveLength(5)
  expect(fetch).not.toHaveBeenCalled()
})

test('registers, after fixing an error from the API', async () => {
  const taken = { error: { code: 'email_taken', message: 'Check', fields: { email: 'Already exists.' } } }
  const user = { id: 1, first_name: 'Ana' }
  const { fetch, onSuccess } = setup(Response.json(taken, { status: 409 }), Response.json(user, { status: 201 }))
  submit()
  await screen.findAllByRole('alert')
  type('Name', 'Ana')
  type('Last name', 'Diaz')
  await pickDate('1990', '4', 'May 17')
  type('Email', 'ana@example.com')
  type('Password', 'correct horse')
  submit()
  await screen.findByText('Already exists.')

  type('Email', 'ana2@example.com')
  await waitFor(() => expect(screen.queryByText('Already exists.')).toBeNull())
  submit()
  await waitFor(() => expect(onSuccess).toHaveBeenCalled())
  expect(JSON.parse(fetch.mock.calls[1]![1].body as string)).toEqual({
    first_name: 'Ana',
    last_name: 'Diaz',
    date_of_birth: '1990-05-17',
    email: 'ana2@example.com',
    password: 'correct horse',
  })
})
