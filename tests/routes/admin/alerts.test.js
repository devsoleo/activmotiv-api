import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import request from 'supertest'
import express from 'express'
import dayjs from 'dayjs'

import alertsRouter from '@/routes/admin/routes/alerts.js'
import pool from '@/database/postgresql/index.js'

const app = express()
app.use(express.json())
app.use('/admin/alerts', alertsRouter)

describe('GET /admin/alerts', () => {
  let mockClient

  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()

    mockClient = {
      query: vi.fn(),
      release: vi.fn(),
    }
    pool.getClient.mockResolvedValue(mockClient)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('génère une alerte "Recharge capteur" 14 jours après la date de création', async () => {
    const fixedNow = new Date('2026-01-15T12:00:00Z') // Day 14 after 2026-01-01
    vi.setSystemTime(fixedNow)

    const userCreatedAt = '2026-01-01T10:00:00Z'
    const mockUsers = [{ id: 1, uid: 'USR001', team: 1, created_at: userCreatedAt }]

    // 1st query gets users list
    mockClient.query.mockResolvedValueOnce({ rows: mockUsers })
    // Subsequent queries for forms, popups, sensor checks return 1 (no missing data alert)
    mockClient.query.mockResolvedValue({ rows: [{ count: '1' }] })

    const res = await request(app).get('/admin/alerts')

    expect(res.status).toBe(200)
    expect(res.body.alerts).toBeDefined()
    
    const rechargeAlerts = res.body.alerts.filter(a => a.type === 'Recharge capteur')
    expect(rechargeAlerts.length).toBeGreaterThan(0)
    expect(rechargeAlerts[0]).toMatchObject({
      uid: 'USR001',
      type: 'Recharge capteur',
      date: '15/01/2026'
    })
  })
})
