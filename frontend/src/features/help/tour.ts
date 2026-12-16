export const START_TOUR_EVENT = 'officeflow:start-tour'

export function tourDoneKey(userId: number): string {
  return `officeflow.tour.done.${userId}`
}

export function isTourDone(userId: number): boolean {
  try {
    return window.localStorage.getItem(tourDoneKey(userId)) === '1'
  } catch {
    return false
  }
}

export function markTourDone(userId: number): void {
  try {
    window.localStorage.setItem(tourDoneKey(userId), '1')
  } catch {
  }
}

export function startTour(): void {
  window.dispatchEvent(new Event(START_TOUR_EVENT))
}
