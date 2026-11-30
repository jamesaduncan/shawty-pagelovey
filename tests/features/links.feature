# Needs a saved session: npm run login -- .auth/alice.json <BASE_URL>/auth/login
@session:alice
Feature: Signed-in link management

  Background:
    Given I am signed in as "alice"
    And afterwards I DELETE "/data/links.html#l-{{run}}"

  Scenario: create, list, follow and delete a custom link
    When I POST to "/data/links.html" with HTML:
      """
      <li itemscope itemtype="urn:LongURL"><meta itemprop="url" content="https://example.com/{{run}}"><meta itemprop="code" content="{{run}}"></li>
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
    When I DELETE "/data/links.html#l-{{run}}"
    Then the status is one of "204, 200"
    Given I am anonymous
    When I GET "/s/{{run}}"
    Then the status is 404

  Scenario: random codes are generated when none is given
    When I POST to "/data/links.html" with HTML:
      """
      <li itemscope itemtype="urn:LongURL"><meta itemprop="url" content="https://example.com/{{run}}/random"></li>
      """
    Then the status is 206
    When I remember the itemprop "code" as "code"
    And afterwards I DELETE "/data/links.html#l-{{saved.code}}"
    Then the body contains "https://example.com/{{run}}/random"

  Scenario: a taken code is refused
    When I POST to "/data/links.html" with HTML:
      """
      <li itemscope itemtype="urn:LongURL"><meta itemprop="url" content="https://example.com/a"><meta itemprop="code" content="{{run}}"></li>
      """
    And I POST to "/data/links.html" with HTML:
      """
      <li itemscope itemtype="urn:LongURL"><meta itemprop="url" content="https://example.com/b"><meta itemprop="code" content="{{run}}"></li>
      """
    Then the status is 422

  Scenario: concurrent creates of one code produce exactly one link
    When I POST to "/data/links.html" 3 times at once with HTML:
      """
      <li itemscope itemtype="urn:LongURL"><meta itemprop="url" content="https://example.com/race"><meta itemprop="code" content="{{run}}"></li>
      """
    Then exactly 1 response has status 206
    And every other response has status 422

  Scenario Outline: hostile or malformed URLs are rejected
    When I POST to "/data/links.html" with HTML:
      """
      <li itemscope itemtype="urn:LongURL"><meta itemprop="url" content="<url>"></li>
      """
    Then the status is 422
    Examples:
      | url                 |
      | javascript:alert(1) |
      | data:text/html,hi   |
      | ftp://files.test/x  |
      | not a url           |

  Scenario: you can't delete a code you don't own
    When I DELETE "/data/links.html#l-nobody-owns-{{run}}"
    Then the status is one of "403, 404"
