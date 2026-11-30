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
      | /favicon.svg |

  Scenario Outline: internal documents stay private
    Given I am anonymous
    When I GET "<path>"
    Then the status is 401
    Examples:
      | path                  |
      | /data/links.html      |
      | /system/authz.html    |
      | /system/schema.html   |
      | /system/triggers.html |
      | /anything-else.html   |

  Scenario Outline: the delete API needs a session
    Given I am anonymous
    When I <method> "/api/links"
    Then the status is 401
    Examples:
      | method |
      | DELETE |

  Scenario: anonymous create is refused
    Given I am anonymous
    When I POST to "/data/links.html" with HTML:
      """
      <li itemscope itemtype="urn:LongURL"><meta itemprop="url" content="https://example.com/{{run}}"></li>
      """
    Then the status is one of "401, 403"

  Scenario: anonymous visitors can't write data documents directly without a selector
    Given I am anonymous
    When I POST to "/data/links.html" with JSON:
      """
      {}
      """
    Then the status is one of "401, 403, 405"

  Scenario: unknown short links get the friendly 404
    Given I am anonymous
    When I GET "/s/{{run}}"
    Then the status is 404
    And the body contains "Link not found"
