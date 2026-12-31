import { provideHttpClient } from '@angular/common/http'
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'

import { JexlEvaluator } from '../../evaluators/jexl-evaluator/jexl-evaluator'
import {
  THESEAM_API_CONFIG,
  THESEAM_API_CONFIG_DEFAULT,
} from '../../tokens/api-config'
import { THESEAM_DYNAMIC_VALUE_EVALUATOR } from '../../tokens/dynamic-value-evaluator'
import { DynamicActionApiDef } from './dynamic-action-api-def'
import { DynamicActionApiService } from './dynamic-action-api.service'

describe('DynamicActionApiService', () => {
  const profileInfo = { name: 'Bob', age: 24 }

  let service: DynamicActionApiService
  let http: HttpTestingController

  beforeEach(() => {
    // The service always warns that it is not ready for production.
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        DynamicActionApiService,
        {
          provide: THESEAM_DYNAMIC_VALUE_EVALUATOR,
          useClass: JexlEvaluator,
          multi: true,
        },
      ],
    })
    service = TestBed.inject(DynamicActionApiService)
    http = TestBed.inject(HttpTestingController)
  })

  afterEach(() => {
    http.verify()
    jest.restoreAllMocks()
  })

  /** Executes the action and waits for its values to be evaluated. */
  async function exec(args: DynamicActionApiDef) {
    const response = service.exec(args, {})
    await new Promise((resolve) => setTimeout(resolve))
    return { response }
  }

  it('should be created', () => {
    expect(service).toBeTruthy()
  })

  // A default config is providedIn root, so this just makes sure that the
  // default config is still being provided correctly.
  it('should have an api config', () => {
    expect(TestBed.inject(THESEAM_API_CONFIG)).toEqual([
      THESEAM_API_CONFIG_DEFAULT,
    ])
  })

  it('should return "GET" request data', async () => {
    const { response } = await exec({
      type: 'api',
      method: 'GET',
      endpoint: 'http://example.com/profile',
    })

    http
      .expectOne({ method: 'GET', url: 'http://example.com/profile' })
      .flush(profileInfo)

    expect(await response).toEqual(profileInfo)
  })

  it('should return "POST" request data', async () => {
    const body = { userName: 'bob@example.com' }
    const { response } = await exec({
      type: 'api',
      method: 'POST',
      endpoint: 'http://example.com/profile',
      body,
    })

    const req = http.expectOne({
      method: 'POST',
      url: 'http://example.com/profile',
    })
    expect(req.request.body).toEqual(body)
    req.flush(profileInfo)

    expect(await response).toEqual(profileInfo)
  })

  it('should add the default config headers to a request', async () => {
    const { response } = await exec({ type: 'api' })

    const req = http.expectOne('/')
    expect(req.request.headers.get('Content-Type')).toBe('application/json')
    req.flush(profileInfo)

    expect(await response).toEqual(profileInfo)
  })

  it('should append config url to endpoint', async () => {
    const { response } = await exec({
      type: 'api',
      endpoint: 'user/Bob/profile',
    })

    http.expectOne('/user/Bob/profile').flush(profileInfo)

    expect(await response).toEqual(profileInfo)
  })

  it.todo('should add the config headers to a request matching provided id')
  it.todo(
    'should still execute request if a config with matching id does not exist',
  )
  it.todo('should build headers value')
  it.todo('should use endpoint only as url')
  it.todo('should use correct request method')
  it.todo('should build body value')
  it.todo('should build params value')
})
