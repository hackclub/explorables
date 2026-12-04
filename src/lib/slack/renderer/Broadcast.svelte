<script lang="ts">
	let { range }: { range: string } = $props();
</script>

<span
	class="c-mrkdwn__broadcast c-mrkdwn__broadcast--link c-mrkdwn__broadcast--mention"
	data-broadcast-id="BK{range}"
	data-stringify-text="@{range}"
>
	@{range}
</span>
