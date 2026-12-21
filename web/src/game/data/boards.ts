import type { BoardPreset } from '../model'
import { biJunior } from './biJunior'
import { monopoly } from './monopoly'

export const boards: BoardPreset[] = [biJunior, monopoly]
export const boardById = (id: string): BoardPreset => boards.find((b) => b.id === id) ?? biJunior
