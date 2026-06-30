import { SignUp } from '@clerk/nextjs'

export function generateStaticParams() {
  return [{}]
}

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0a0c10]">
      <SignUp />
    </div>
  )
}