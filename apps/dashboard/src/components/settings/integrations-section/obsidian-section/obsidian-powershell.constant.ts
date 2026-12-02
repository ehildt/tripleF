export const OBSIDIAN_WINDOWS_DISCOVERY_COMMANDS = [
  '$network = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } | Select-Object -First 1',
  '$computerName = [System.Net.Dns]::GetHostName()',
  '$obsidianHost = [System.Net.Dns]::GetHostEntry($computerName).HostName',
  '',
  '$network | Format-List InterfaceAlias,IPv4Address,IPv4DefaultGateway',
  'Get-DnsClient -InterfaceIndex $network.InterfaceIndex | Format-List InterfaceAlias,ConnectionSpecificSuffix',
  '$computerName',
  '$obsidianHost',
  'Get-NetConnectionProfile | Format-Table InterfaceAlias,NetworkCategory',
].join('\n');

export const OBSIDIAN_WINDOWS_CONNECTIVITY_COMMANDS = [
  "$obsidianHost = 'your-host.example'",
  '$obsidianPort = 27124',
  'Resolve-DnsName $obsidianHost',
  'Test-NetConnection -ComputerName $obsidianHost -Port $obsidianPort',
].join('\n');

export const OBSIDIAN_WINDOWS_TLS_COMMAND =
  'curl.exe --include --max-time 10 --cacert "$HOME\\Downloads\\obsidian-local-rest-api.crt" "https://${obsidianHost}:${obsidianPort}/"';
