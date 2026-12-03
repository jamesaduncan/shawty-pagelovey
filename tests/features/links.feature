# Needs a saved session: npm run login -- .auth/alice.json <BASE_URL>/auth/login
@session:alice
Feature: Signed-in link management

  Background:
    Given I am signed in as "alice"
    And afterwards I DELETE "/index.html#test-{{run}}"

  Scenario: create, list, follow and delete a custom link
    When I POST to "/index.html" with HTML:
      """
      <li itemprop="link" itemscope itemtype="urn:LongURL" id="test-{{run}}">
        <div class="link-main">
          <button type="button" class="short-link"><span itemprop="code">{{run}}</span></button>
          <div class="link-destination">
            <span class="link-url" itemprop="url">https://example.com/{{run}}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
          </div>
        </div>
        <div class="link-actions">
          <button type="button" command="--remove" commandfor="test-{{run}}" aria-label="Delete link">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
          </button>
        </div>
      </li>
      """
    Then the status is 206
    And the response does not mention "owner"
    When I GET "/"
    Then the body contains "/s/{{run}}"
    Given I am anonymous
    When I GET "/s/{{run}}"
    Then the status is 302
    And the header "Location" is "https://example.com/{{run}}"
    And the header "Referrer-Policy" is "no-referrer"
    Given I am signed in as "alice"
    When I DELETE "/index.html#test-{{run}}"
    Then the status is one of "204, 200"
    Given I am anonymous
    When I GET "/s/{{run}}"
    Then the status is 404

  Scenario: random codes are generated when none is given
    When I POST to "/index.html" with HTML:
      """
      <li itemprop="link" itemscope itemtype="urn:LongURL" id="test-{{run}}-random">
        <div class="link-main">
          <button type="button" class="short-link"><span itemprop="code"></span></button>
          <div class="link-destination">
            <span class="link-url" itemprop="url">https://example.com/{{run}}/random</span>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
          </div>
        </div>
        <div class="link-actions">
          <button type="button" command="--remove" commandfor="test-{{run}}-random" aria-label="Delete link">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
          </button>
        </div>
      </li>
      """
    Then the status is 206
    When I remember the itemprop "code" as "code"
    And afterwards I DELETE "/index.html#test-{{run}}-random"
    Then the body contains "https://example.com/{{run}}/random"

  Scenario: a taken code is refused
    When I POST to "/index.html" with HTML:
      """
      <li itemprop="link" itemscope itemtype="urn:LongURL" id="test-{{run}}-a">
        <div class="link-main">
          <button type="button" class="short-link"><span itemprop="code">{{run}}</span></button>
          <div class="link-destination">
            <span class="link-url" itemprop="url">https://example.com/a</span>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
          </div>
        </div>
        <div class="link-actions">
          <button type="button" command="--remove" commandfor="test-{{run}}-a" aria-label="Delete link">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
          </button>
        </div>
      </li>
      """
    And I POST to "/index.html" with HTML:
      """
      <li itemprop="link" itemscope itemtype="urn:LongURL" id="test-{{run}}-b">
        <div class="link-main">
          <button type="button" class="short-link"><span itemprop="code">{{run}}</span></button>
          <div class="link-destination">
            <span class="link-url" itemprop="url">https://example.com/b</span>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
          </div>
        </div>
        <div class="link-actions">
          <button type="button" command="--remove" commandfor="test-{{run}}-b" aria-label="Delete link">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
          </button>
        </div>
      </li>
      """
    Then the status is 422
    And afterwards I DELETE "/index.html#test-{{run}}-a"
    And afterwards I DELETE "/index.html#test-{{run}}-b"

  Scenario: concurrent creates of one code produce exactly one link
    When I POST to "/index.html" 3 times at once with HTML:
      """
      <li itemprop="link" itemscope itemtype="urn:LongURL" id="test-{{run}}-{{i}}">
        <div class="link-main">
          <button type="button" class="short-link"><span itemprop="code">{{run}}</span></button>
          <div class="link-destination">
            <span class="link-url" itemprop="url">https://example.com/race</span>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
          </div>
        </div>
        <div class="link-actions">
          <button type="button" command="--remove" commandfor="test-{{run}}-{{i}}" aria-label="Delete link">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
          </button>
        </div>
      </li>
      """
    Then exactly 1 response has status 206
    And every other response has status 422
    And afterwards I DELETE "/index.html#test-{{run}}-0"
    And afterwards I DELETE "/index.html#test-{{run}}-1"
    And afterwards I DELETE "/index.html#test-{{run}}-2"

  Scenario Outline: hostile or malformed URLs are rejected
    When I POST to "/index.html" with HTML:
      """
      <li itemprop="link" itemscope itemtype="urn:LongURL" id="test-{{run}}">
        <div class="link-main">
          <button type="button" class="short-link"><span itemprop="code">{{run}}</span></button>
          <div class="link-destination">
            <span class="link-url" itemprop="url"><url></span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
          </div>
        </div>
        <div class="link-actions">
          <button type="button" command="--remove" commandfor="test-{{run}}" aria-label="Delete link">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
          </button>
        </div>
      </li>
      """
    Then the status is 422
    Examples:
      | url                 |
      | javascript:alert(1) |
      | data:text/html,hi   |
      | ftp://files.test/x  |
      | not a url           |

  Scenario: you can't delete a code you don't own
    When I DELETE "/index.html#test-nobody-owns-{{run}}"
    Then the status is one of "403, 404"
