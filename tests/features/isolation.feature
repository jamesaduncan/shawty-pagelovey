# Needs two saved sessions from two different Google test accounts.
@session:alice @session:bob
Feature: Users are isolated from each other

  Scenario: bob can't see or delete alice's link, but can follow it
    Given I am signed in as "alice"
    And afterwards I DELETE "/data/links.html#test-{{run}}"
    When I POST to "/data/links.html" with HTML:
      """
      <li itemprop="link" itemscope itemtype="urn:LongURL" id="test-{{run}}">
        <div class="link-main">
          <button type="button" class="short-link"><span itemprop="code">{{run}}</span></button>
          <div class="link-destination">
            <span class="link-url" itemprop="url">https://example.com/{{run}}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8 a2 2 0 0 1 2-2h6"/></svg>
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
    Given I am signed in as "bob"
    When I GET "/"
    Then the status is 200
    And the body does not contain "/s/{{run}}"
    When I DELETE "/data/links.html#test-{{run}}"
    Then the status is one of "403, 404"
    Given I am anonymous
    When I GET "/s/{{run}}"
    Then the status is 302
