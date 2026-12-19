import {createComponent, type ApplicationRef, type Type} from '@angular/core'

// Child views share the application's injector and scheduler. Repeated
// exercises should never register additional application bootstrap roots.
export function attachFeature<T>(app: ApplicationRef, hostElement: HTMLElement, component: Type<T>) {
  const view = createComponent(component, {hostElement, environmentInjector:app.injector})
  app.attachView(view.hostView)
  return view
}
