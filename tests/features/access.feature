# Generated from pagelove/system/authz.html. Anonymous only: safe to run any time.
Feature: Access rules on the live host
  The host denies unmatched GETs, so only the paths authz.html opens are public.

  Scenario Outline: the public app shell is reachable
    Given I am anonymous
    When I GET "<path>"
    Then the status is 200
    Examples:
      | path         |
      | /            |
      | /index.html  |

  Scenario Outline: internal documents stay private
    Given I am anonymous
    When I GET "<path>"
    Then the status is 401
    Examples:
      | path                       |
      | /data/links/anonymous.html |
      | /system/authz.html         |
      | /system/schema.html   |
      | /system/triggers.html |

  Scenario: anonymous direct delete is refused
    Given I am anonymous
    When I DELETE "/index.html#l-{{run}}"
    Then the status is one of "401, 403"

  Scenario: anonymous create is refused
    Given I am anonymous
    When I POST to "/index.html" with HTML:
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
    Then the status is one of "401, 403"

  Scenario: anonymous visitors can't write data documents directly without a selector
    Given I am anonymous
    When I POST to "/index.html" with JSON:
      """
      {}
      """
    Then the status is one of "401, 403, 405"

  Scenario: unknown short links get the friendly 404
    Given I am anonymous
    When I GET "/s/{{run}}"
    Then the status is 404
