'use client'
import dynamic from 'next/dynamic'

const SignUp = dynamic(
  () => import('@clerk/nextjs').then((m) => m.SignUp),
  { ssr: false }
)

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0a0c10]">
      <SignUp />
    </div>
  )
}
