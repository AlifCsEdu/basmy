import { NextResponse } from 'next/server'

type SuccessResponse<T> = {
  success: true
  data: T
}

type ErrorResponse = {
  success: false
  error: string
  details?: unknown
}

export function successJson<T>(data: T, init?: ResponseInit) {
  return NextResponse.json<SuccessResponse<T>>({ success: true, data }, init)
}

export function errorJson(error: string, status = 400, details?: unknown) {
  return NextResponse.json<ErrorResponse>({ success: false, error, details }, { status })
}
