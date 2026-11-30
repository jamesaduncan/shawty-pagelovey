# Needs two saved sessions from two different Google test accounts.
@session:alice @session:bob
Feature: Users are isolated from each other

  Scenario: bob can't see or delete alice's link, but can follow it
    Given I am signed in as "alice"
    And afterwards I DELETE "/api/links?code={{run}}"
    When I POST to "/data/links.html" with HTML:
      """
      <li itemscope itemtype="urn:LongURL"><meta itemprop="url" content="https://example.com/{{run}}"><meta itemprop="code" content="{{run}}"></li>
      """
    Then the status is 206
    Given I am signed in as "bob"
    When I GET "/"
    Then the status is 200
    And the body does not contain "/s/{{run}}"
    When I DELETE "/api/links?code={{run}}"
    Then the status is 404
    Given I am anonymous
    When I GET "/s/{{run}}"
    Then the status is 302
